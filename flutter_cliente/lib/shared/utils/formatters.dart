import 'package:intl/intl.dart';

class Formatters {
  static final NumberFormat _currencyFormatter = NumberFormat('#,##0.00', 'en_US');
  static final NumberFormat _integerFormatter = NumberFormat('#,##0', 'en_US');

  static String formatCurrency(double amount) {
    final safe = amount.isFinite ? amount : 0.0;
    return '\$${_currencyFormatter.format(safe)}';
  }

  static String formatNumber(int value) {
    return _integerFormatter.format(value);
  }

  static String formatDate(DateTime? date) {
    if (date == null) return '';
    final day = date.day.toString().padLeft(2, '0');
    final month = date.month.toString().padLeft(2, '0');
    final year = date.year.toString();
    final hour = date.hour.toString().padLeft(2, '0');
    final minute = date.minute.toString().padLeft(2, '0');
    return '$day/$month/$year $hour:$minute';
  }

  static String formatDateOnly(DateTime? date) {
    if (date == null) return '';
    final day = date.day.toString().padLeft(2, '0');
    final month = date.month.toString().padLeft(2, '0');
    final year = date.year.toString();
    return '$day/$month/$year';
  }
}
